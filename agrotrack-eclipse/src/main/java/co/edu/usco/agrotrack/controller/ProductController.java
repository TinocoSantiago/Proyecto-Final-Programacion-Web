package co.edu.usco.agrotrack.controller;

import co.edu.usco.agrotrack.model.Product;
import co.edu.usco.agrotrack.repository.ProductRepository;
import co.edu.usco.agrotrack.repository.CategoryRepository;
import co.edu.usco.agrotrack.service.CodigoService;
import co.edu.usco.agrotrack.service.FileStorageService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;

@RestController
@RequestMapping("/api/productos")
public class ProductController {

    @Autowired
    private ProductRepository productRepository;

    @Autowired
    private CategoryRepository categoryRepository;

    @Autowired
    private FileStorageService fileStorageService;

    @Autowired
    private CodigoService codigoService;

    // --------- LISTAR / OBTENER ---------

    @GetMapping
    public List<Product> listar() {
        return productRepository.findAll();
    }

    @GetMapping("/{id}")
    public ResponseEntity<Product> obtener(@PathVariable Long id) {
        return productRepository.findById(id)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    // --------- CREAR POR JSON (ruta separada) ---------
    // Por si algún cliente externo quiere seguir usando JSON puro.
    @PreAuthorize("hasRole('ADMIN') or hasRole('EMPLEADO')")
    @PostMapping(path = "/json", consumes = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<Product> crearJson(@RequestBody Product product) {
        if (product.getCategoria() != null && product.getCategoria().getId() != null) {
            categoryRepository.findById(product.getCategoria().getId())
                    .ifPresent(product::setCategoria);
        } else {
            product.setCategoria(null);
        }
        if (product.getCodigo() == null || product.getCodigo() <= 0) {
            product.setCodigo(codigoService.nextProductCodigo());
        }
        Product saved = productRepository.save(product);
        return ResponseEntity.ok(saved);
    }

    // --------- CREAR CON FORMULARIO (multipart/form-data) ---------
    // Aquí es donde pega tu formulario de productos.html (FormData)
    @PreAuthorize("hasRole('ADMIN') or hasRole('EMPLEADO')")
    @PostMapping   // SIN "consumes": acepta multipart sin pelearse con Spring
    public ResponseEntity<Product> crearMultipart(
            @RequestParam("nombre") String nombre,
            @RequestParam(value = "descripcion", required = false) String descripcion,
            @RequestParam("precio") BigDecimal precio,
            @RequestParam("stock") Integer stock,
            @RequestParam(value = "stockMinimo", required = false) Integer stockMinimo,
            @RequestParam(value = "categoria.id", required = false) Long categoriaId,
            @RequestParam(value = "file", required = false) MultipartFile file,
            @RequestParam(value = "imagen", required = false) String imagen
    ) {
        try {
            Product p = new Product();
            p.setNombre(nombre);
            p.setDescripcion(descripcion);
            p.setPrecio(precio);
            p.setStock(stock);
            p.setStockMinimo(stockMinimo != null ? stockMinimo : 0);

            if (categoriaId != null) {
                categoryRepository.findById(categoriaId).ifPresent(p::setCategoria);
            }

            if (p.getCodigo() == null || p.getCodigo() <= 0) {
                p.setCodigo(codigoService.nextProductCodigo());
            }

            // Imagen: primero archivo, luego string
            if (file != null && !file.isEmpty()) {
                String path = fileStorageService.store(file);
                p.setImagen(path);
            } else if (imagen != null && !imagen.isBlank()) {
                p.setImagen(imagen);
            }

            Product saved = productRepository.save(p);
            return ResponseEntity.ok(saved);
        } catch (IOException ex) {
            return ResponseEntity.status(500).body(null);
        }
    }

    // --------- ACTUALIZAR CON FORMULARIO (multipart/form-data) ---------
    @PreAuthorize("hasRole('ADMIN')")
    @PutMapping("/{id}")
    public ResponseEntity<Product> actualizarMultipart(
            @PathVariable Long id,
            @RequestParam(value = "nombre", required = false) String nombre,
            @RequestParam(value = "descripcion", required = false) String descripcion,
            @RequestParam(value = "precio", required = false) BigDecimal precio,
            @RequestParam(value = "stock", required = false) Integer stock,
            @RequestParam(value = "stockMinimo", required = false) Integer stockMinimo,
            @RequestParam(value = "categoria.id", required = false) Long categoriaId,
            @RequestParam(value = "file", required = false) MultipartFile file,
            @RequestParam(value = "imagen", required = false) String imagen
    ) {
        Optional<Product> opt = productRepository.findById(id);
        if (opt.isEmpty()) {
            return ResponseEntity.notFound().build();
        }

        Product existente = opt.get();

        if (nombre != null) existente.setNombre(nombre);
        if (descripcion != null) existente.setDescripcion(descripcion);
        if (precio != null) existente.setPrecio(precio);
        if (stock != null) existente.setStock(stock);
        if (stockMinimo != null) existente.setStockMinimo(stockMinimo);

        if (categoriaId != null) {
            categoryRepository.findById(categoriaId).ifPresent(existente::setCategoria);
        }

        try {
            if (file != null && !file.isEmpty()) {
                String path = fileStorageService.store(file);
                existente.setImagen(path);
            } else if (imagen != null) {
                existente.setImagen(imagen);
            }
        } catch (IOException ignored) {
        }

        Product saved = productRepository.save(existente);
        return ResponseEntity.ok(saved);
    }

    // --------- ELIMINAR ---------

    @PreAuthorize("hasRole('ADMIN')")
    @DeleteMapping("/{id}")
    public ResponseEntity<Void> eliminar(@PathVariable Long id) {
        if (!productRepository.existsById(id)) {
            return ResponseEntity.notFound().build();
        }
        productRepository.deleteById(id);
        return ResponseEntity.noContent().build();
    }

    // --------- CONSULTA "EN RIESGO" ---------

    @GetMapping("/en-riesgo")
    public List<Product> productosEnRiesgo() {
        return productRepository.findProductosEnRiesgo();
    }
}