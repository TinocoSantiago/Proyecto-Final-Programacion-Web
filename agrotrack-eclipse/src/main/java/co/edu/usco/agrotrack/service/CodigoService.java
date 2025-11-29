package co.edu.usco.agrotrack.service;

import co.edu.usco.agrotrack.repository.ProductRepository;
import co.edu.usco.agrotrack.repository.UsuarioRepository;
import org.springframework.stereotype.Service;

import java.util.HashSet;
import java.util.List;
import java.util.Set;

@Service
public class CodigoService {

    private final ProductRepository productRepository;
    private final UsuarioRepository usuarioRepository;

    public CodigoService(ProductRepository productRepository, UsuarioRepository usuarioRepository) {
        this.productRepository = productRepository;
        this.usuarioRepository = usuarioRepository;
    }

    public int nextProductCodigo() {
        List<Integer> used = productRepository.findAllCodigosSorted();
        return computeNext(used);
    }

    public int nextUsuarioCodigo() {
        List<Integer> used = usuarioRepository.findAllCodigosSorted();
        return computeNext(used);
    }

    private int computeNext(List<Integer> usedList) {
        Set<Integer> used = new HashSet<>();
        if (usedList != null) {
            for (Integer v : usedList) if (v != null && v > 0) used.add(v);
        }
        int candidate = 1;
        while (used.contains(candidate)) candidate++;
        return candidate;
    }
}
