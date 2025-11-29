package co.edu.usco.agrotrack.config;

import co.edu.usco.agrotrack.model.Rol;
import co.edu.usco.agrotrack.model.Usuario;
import co.edu.usco.agrotrack.repository.RolRepository;
import co.edu.usco.agrotrack.repository.UsuarioRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.util.HashSet;
import java.util.Set;

@Component
@Transactional
public class DataInitializer implements CommandLineRunner {

    private static final Logger logger = LoggerFactory.getLogger(DataInitializer.class);

    @Autowired
    private UsuarioRepository usuarioRepository;

    @Autowired
    private RolRepository rolRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Override
    public void run(String... args) {
        logger.info("Starting DataInitializer (roles & default users)...");

        // Crear roles si no existen
        Rol rolAdmin = rolRepository.findByNombre("ROLE_ADMIN")
                .orElseGet(() -> rolRepository.save(new Rol("ROLE_ADMIN")));

        Rol rolEmpleado = rolRepository.findByNombre("ROLE_EMPLEADO")
                .orElseGet(() -> rolRepository.save(new Rol("ROLE_EMPLEADO")));

        Rol rolConsulta = rolRepository.findByNombre("ROLE_CONSULTA")
                .orElseGet(() -> rolRepository.save(new Rol("ROLE_CONSULTA")));

        logger.info("Roles ensured: {}, {}, {}", rolAdmin.getNombre(), rolEmpleado.getNombre(), rolConsulta.getNombre());

        // Usuario ADMIN -> solo ROLE_ADMIN
        if (!usuarioRepository.existsByUsername("admin")) {
            Usuario admin = new Usuario();
            admin.setUsername("admin");
            admin.setPassword(passwordEncoder.encode("admin123"));
            admin.setEmail("admin@agrotrack.com");
            admin.setProveedor("LOCAL");
            Set<Rol> adminRoles = new HashSet<>();
            adminRoles.add(rolAdmin);
            admin.setRoles(adminRoles);
            usuarioRepository.save(admin);
            logger.info("Created default admin user 'admin'");
        } else {
            logger.info("Admin user already exists, skipping creation");
        }

        // Usuario EMPLEADO -> solo ROLE_EMPLEADO
        if (!usuarioRepository.existsByUsername("empleado")) {
            Usuario empleado = new Usuario();
            empleado.setUsername("empleado");
            empleado.setPassword(passwordEncoder.encode("empleado123"));
            empleado.setEmail("empleado@agrotrack.com");
            empleado.setProveedor("LOCAL");
            Set<Rol> empleadoRoles = new HashSet<>();
            empleadoRoles.add(rolEmpleado);
            empleado.setRoles(empleadoRoles);
            usuarioRepository.save(empleado);
            logger.info("Created default empleado user 'empleado'");
        } else {
            logger.info("Empleado user already exists, skipping creation");
        }

        // Usuario CONSULTA -> solo ROLE_CONSULTA
        if (!usuarioRepository.existsByUsername("consulta")) {
            Usuario consulta = new Usuario();
            consulta.setUsername("consulta");
            consulta.setPassword(passwordEncoder.encode("consulta123"));
            consulta.setEmail("consulta@agrotrack.com");
            consulta.setProveedor("LOCAL");
            Set<Rol> consultaRoles = new HashSet<>();
            consultaRoles.add(rolConsulta);
            consulta.setRoles(consultaRoles);
            usuarioRepository.save(consulta);
            logger.info("Created default consulta user 'consulta'");
        } else {
            logger.info("Consulta user already exists, skipping creation");
        }

        logger.info("DataInitializer finished (roles & users). Categories handled by CategoryDataInitializer.");
    }
}