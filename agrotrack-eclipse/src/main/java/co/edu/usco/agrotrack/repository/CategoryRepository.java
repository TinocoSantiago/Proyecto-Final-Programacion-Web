package co.edu.usco.agrotrack.repository;

import co.edu.usco.agrotrack.model.Category;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CategoryRepository extends JpaRepository<Category, Long> {
    boolean existsByNombreIgnoreCase(String nombre);
}
