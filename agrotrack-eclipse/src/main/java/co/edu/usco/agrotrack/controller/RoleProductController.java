package co.edu.usco.agrotrack.controller;

import co.edu.usco.agrotrack.model.Product;
import co.edu.usco.agrotrack.repository.CategoryRepository;
import co.edu.usco.agrotrack.repository.ProductRepository;
import co.edu.usco.agrotrack.service.CodigoService;
import co.edu.usco.agrotrack.service.FileStorageService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.util.List;

@RestController
public class RoleProductController {

    @Autowired
    private ProductRepository productRepository;

    @Autowired
    private CategoryRepository categoryRepository;

    @Autowired
    private FileStorageService fileStorageService;

    @Autowired
    private CodigoService codigoService;

    // ---- ADMIN endpoints (full CRUD) ----
    @PreAuthorize("hasRole('ADMIN')")
    @GetMapping("/api/admin/productos")
    public List<Product> listarAdmin(@RequestParam(value = "categoriaId", required = false) Long categoriaId) {
        if (categoriaId != null) {
            return productRepository.findByCategoria_Id(categoriaId);
        }
        return productRepository.findAll();
    }

    @PreAuthorize("hasRole('ADMIN')")
    @GetMapping("/api/admin/productos/{id}")
    public ResponseEntity<Product> getById(@PathVariable Long id) {
        return productRepository.findById(id).map(ResponseEntity::ok).orElse(ResponseEntity.notFound().build());
    }

    @PreAuthorize("hasRole('ADMIN')")
    @GetMapping("/api/admin/productos/by-codigo/{codigo}")
    public ResponseEntity<Product> getByCodigoAdmin(@PathVariable Integer codigo) {
        return productRepository.findByCodigo(codigo)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    @PreAuthorize("hasRole('ADMIN')")
    @PostMapping(path = "/api/admin/productos", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<Product> crearAdmin(@ModelAttribute Product product,
                                              @RequestParam(value = "file", required = false) MultipartFile file,
                                              @RequestParam(value = "categoria.id", required = false) Long categoriaId) {
        try {
            product.setId(null);
            if (product.getCodigo() == null || product.getCodigo() <= 0) {
                product.setCodigo(codigoService.nextProductCodigo());
            }
            
            // Asignar categoría si se proporcionó el ID
            if (categoriaId != null) {
                categoryRepository.findById(categoriaId).ifPresent(product::setCategoria);
            }
            
            if (file != null && !file.isEmpty()) {
                String path = fileStorageService.store(file);
                product.setImagen(path);
            }
            Product saved = productRepository.save(product);
            return ResponseEntity.ok(saved);
        } catch (IOException e) {
            return ResponseEntity.status(500).build();
        }
    }

    @PreAuthorize("hasRole('ADMIN')")
    @PutMapping(path = "/api/admin/productos/{id}", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<Product> actualizarAdmin(@PathVariable Long id,
                                                    @ModelAttribute Product product,
                                                    @RequestParam(value = "file", required = false) MultipartFile file,
                                                    @RequestParam(value = "categoria.id", required = false) Long categoriaId) {
        return productRepository.findById(id)
                .map(existente -> {
                    existente.setNombre(product.getNombre());
                    existente.setDescripcion(product.getDescripcion());
                    existente.setPrecio(product.getPrecio());
                    existente.setStock(product.getStock());
                    existente.setStockMinimo(product.getStockMinimo());
                    
                    // Actualizar categoría si se proporcionó el ID
                    if (categoriaId != null) {
                        categoryRepository.findById(categoriaId).ifPresent(existente::setCategoria);
                    } else if (product.getCategoria() != null) {
                        existente.setCategoria(product.getCategoria());
                    }
                    
                    // persist imagen field if provided via upload
                    try {
                        if (file != null && !file.isEmpty()) {
                            String path = fileStorageService.store(file);
                            existente.setImagen(path);
                        } else if (product.getImagen() != null) {
                            // if client provided imagen string, keep it
                            existente.setImagen(product.getImagen());
                        }
                    } catch (IOException ex) {
                        // ignore storing error for now
                    }
                    return ResponseEntity.ok(productRepository.save(existente));
                })
                .orElse(ResponseEntity.notFound().build());
    }

    @PreAuthorize("hasRole('ADMIN')")
    @DeleteMapping("/api/admin/productos/{id}")
    public ResponseEntity<Void> eliminarAdmin(@PathVariable Long id) {
        if (!productRepository.existsById(id)) {
            return ResponseEntity.notFound().build();
        }
        productRepository.deleteById(id);
        return ResponseEntity.noContent().build();
    }

    // ---- EMPLEADO endpoints (view + update stock + create) ----
    @PreAuthorize("hasRole('EMPLEADO')")
    @GetMapping("/api/empleado/productos")
    public List<Product> listarEmpleado() {
        return productRepository.findAll();
    }

    @PreAuthorize("hasRole('EMPLEADO')")
    @GetMapping("/api/empleado/productos/{id}")
    public ResponseEntity<Product> getEmpleadoById(@PathVariable Long id) {
        return productRepository.findById(id)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    // Allow empleado to create products (only create) - accept multipart
    @PreAuthorize("hasRole('EMPLEADO')")
    @PostMapping(path = "/api/empleado/productos", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<Product> crearEmpleado(@ModelAttribute Product product,
                                                 @RequestParam(value = "file", required = false) MultipartFile file,
                                                 @RequestParam(value = "categoria.id", required = false) Long categoriaId) {
        try {
            product.setId(null);
            if (product.getCodigo() == null || product.getCodigo() <= 0) {
                product.setCodigo(codigoService.nextProductCodigo());
            }
            
            // Asignar categoría si se proporcionó el ID
            if (categoriaId != null) {
                categoryRepository.findById(categoriaId).ifPresent(product::setCategoria);
            }
            
            if (file != null && !file.isEmpty()) {
                String path = fileStorageService.store(file);
                product.setImagen(path);
            }
            Product saved = productRepository.save(product);
            return ResponseEntity.ok(saved);
        } catch (IOException e) {
            return ResponseEntity.status(500).build();
        }
    }

    @PreAuthorize("hasRole('EMPLEADO')")
    @PatchMapping("/api/empleado/productos/{id}/stock")
    public ResponseEntity<Product> actualizarStockEmpleado(@PathVariable Long id, @RequestBody StockUpdate body) {
        return productRepository.findById(id)
                .map(existente -> {
                    existente.setStock(body.getStock());
                    return ResponseEntity.ok(productRepository.save(existente));
                })
                .orElse(ResponseEntity.notFound().build());
    }

    // ---- CONSULTA endpoints (read-only) ----
    @PreAuthorize("hasRole('CONSULTA')")
    @GetMapping("/api/consulta/productos")
    public List<Product> listarConsulta() {
        return productRepository.findAll();
    }

    @PreAuthorize("hasRole('CONSULTA')")
    @GetMapping("/api/consulta/productos/{id}")
    public ResponseEntity<Product> getConsultaById(@PathVariable Long id) {
        return productRepository.findById(id)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    // DTO for stock update
    public static class StockUpdate {
        private Integer stock;

        public Integer getStock() {
            return stock;
        }

        public void setStock(Integer stock) {
            this.stock = stock;
        }
    }
    
}