package co.edu.usco.agrotrack.service;

import co.edu.usco.agrotrack.model.Product;
import co.edu.usco.agrotrack.model.Usuario;
import co.edu.usco.agrotrack.repository.ProductRepository;
import co.edu.usco.agrotrack.repository.UsuarioRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.stereotype.Component;

import java.util.HashSet;
import java.util.List;
import java.util.Set;

@Component
public class CodigoBackfillRunner implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(CodigoBackfillRunner.class);

    private final ProductRepository productRepository;
    private final UsuarioRepository usuarioRepository;

    public CodigoBackfillRunner(ProductRepository productRepository, UsuarioRepository usuarioRepository) {
        this.productRepository = productRepository;
        this.usuarioRepository = usuarioRepository;
    }

    @Override
    public void run(ApplicationArguments args) {
        backfillProductos();
        backfillUsuarios();
    }

    private void backfillProductos() {
        List<Product> all = productRepository.findAll();
        Set<Integer> used = new HashSet<>();
        for (Product p : all) {
            Integer c = p.getCodigo();
            if (c != null && c > 0) used.add(c);
        }
        int assigned = 0;
        for (Product p : all) {
            if (p.getCodigo() == null || p.getCodigo() <= 0) {
                int next = nextAvailable(used);
                p.setCodigo(next);
                used.add(next);
                productRepository.save(p);
                assigned++;
            }
        }
        if (assigned > 0) {
            log.info("Asignados {} códigos faltantes a productos", assigned);
        }
    }

    private void backfillUsuarios() {
        List<Usuario> all = usuarioRepository.findAll();
        Set<Integer> used = new HashSet<>();
        for (Usuario u : all) {
            Integer c = u.getCodigo();
            if (c != null && c > 0) used.add(c);
        }
        int assigned = 0;
        for (Usuario u : all) {
            if (u.getCodigo() == null || u.getCodigo() <= 0) {
                int next = nextAvailable(used);
                u.setCodigo(next);
                used.add(next);
                usuarioRepository.save(u);
                assigned++;
            }
        }
        if (assigned > 0) {
            log.info("Asignados {} códigos faltantes a usuarios", assigned);
        }
    }

    private int nextAvailable(Set<Integer> used) {
        int c = 1;
        while (used.contains(c)) c++;
        return c;
    }
}
