package co.edu.usco.agrotrack.repository;

import co.edu.usco.agrotrack.model.Product;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.util.List;
import java.util.Optional;

public interface ProductRepository extends JpaRepository<Product, Long> {

    @Query("SELECT p FROM Product p WHERE p.stock <= p.stockMinimo")
    List<Product> findProductosEnRiesgo();
    
    // Método para filtrar productos por categoría
    List<Product> findByCategoria_Id(Long categoriaId);

    Optional<Product> findByCodigo(Integer codigo);

    @Query("SELECT p.codigo FROM Product p ORDER BY p.codigo ASC")
    List<Integer> findAllCodigosSorted();
}