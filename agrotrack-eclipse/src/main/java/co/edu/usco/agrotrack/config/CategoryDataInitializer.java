package co.edu.usco.agrotrack.config;

import co.edu.usco.agrotrack.model.Category;
import co.edu.usco.agrotrack.repository.CategoryRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.CommandLineRunner;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Component
public class CategoryDataInitializer implements CommandLineRunner {

    private static final Logger log = LoggerFactory.getLogger(CategoryDataInitializer.class);
    private final CategoryRepository categoryRepository;

    public CategoryDataInitializer(CategoryRepository categoryRepository) {
        this.categoryRepository = categoryRepository;
    }

    @Override
    @Transactional
    public void run(String... args) {
        log.info("Checking default categories presence...");
        // Siempre intentar asegurar las 8 categorías requeridas
        createIfMissing("Semillas", "Semillas para siembra y cultivo");
        createIfMissing("Fertilizantes", "Fertilizantes químicos y orgánicos");
        createIfMissing("Herbicidas y pesticidas", "Productos para control de plagas y malezas");
        createIfMissing("Herramientas manuales", "Palas, azadones, machetes y otras herramientas");
        createIfMissing("Maquinaria agrícola", "Equipos y maquinaria para labores agrícolas");
        createIfMissing("Riego y aspersores", "Equipos y accesorios de riego");
        createIfMissing("Sustratos y abonos orgánicos", "Sustratos, compost y abonos orgánicos");
        createIfMissing("Accesorios y protección", "Guantes, botas y elementos de protección personal");
        log.info("Default categories check completed");
    }

    private void createIfMissing(String nombre, String descripcion) {
        if (categoryRepository.existsByNombreIgnoreCase(nombre)) {
            log.debug("Category already exists: {}", nombre);
            return;
        }
        log.info("Creating default category: {}", nombre);
        Category c = new Category();
        c.setNombre(nombre);
        c.setDescripcion(descripcion);
        categoryRepository.save(c);
    }
}