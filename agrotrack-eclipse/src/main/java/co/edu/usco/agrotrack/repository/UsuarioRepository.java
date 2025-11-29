package co.edu.usco.agrotrack.repository;

import co.edu.usco.agrotrack.model.Usuario;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.util.List;
import java.util.Optional;

public interface UsuarioRepository extends JpaRepository<Usuario, Long> {

    Optional<Usuario> findByUsername(String username);

    boolean existsByUsername(String username);

    Optional<Usuario> findByEmail(String email);

    boolean existsByEmail(String email);

    Optional<Usuario> findByCodigo(Integer codigo);

    @Query("SELECT u.codigo FROM Usuario u ORDER BY u.codigo ASC")
    List<Integer> findAllCodigosSorted();
}