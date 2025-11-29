package co.edu.usco.agrotrack.controller;

import co.edu.usco.agrotrack.model.Category;
import co.edu.usco.agrotrack.repository.CategoryRepository;
import jakarta.validation.Valid;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/categorias")
public class CategoryController {

    @Autowired
    private CategoryRepository categoryRepository;

    @GetMapping
    public List<Category> listar() {
        return categoryRepository.findAll();
    }

    @GetMapping("/{id}")
    public ResponseEntity<Category> obtener(@PathVariable Long id) {
        return categoryRepository.findById(id)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    @PreAuthorize("hasAnyRole('ADMIN', 'EMPLEADO')")
    @PostMapping
    public Category crear(@Valid @RequestBody Category category) {
        return categoryRepository.save(category);
    }

    @PreAuthorize("hasAnyRole('ADMIN', 'EMPLEADO')")
    @PutMapping("/{id}")
    public ResponseEntity<Category> actualizar(@PathVariable Long id,
                                               @Valid @RequestBody Category category) {
        return categoryRepository.findById(id)
                .map(existente -> {
                    existente.setNombre(category.getNombre());
                    existente.setDescripcion(category.getDescripcion());
                    return ResponseEntity.ok(categoryRepository.save(existente));
                })
                .orElse(ResponseEntity.notFound().build());
    }

    @PreAuthorize("hasRole('ADMIN')")
    @DeleteMapping("/{id}")
    public ResponseEntity<Void> eliminar(@PathVariable Long id) {
        if (!categoryRepository.existsById(id)) {
            return ResponseEntity.notFound().build();
        }
        categoryRepository.deleteById(id);
        return ResponseEntity.noContent().build();
    }
}
