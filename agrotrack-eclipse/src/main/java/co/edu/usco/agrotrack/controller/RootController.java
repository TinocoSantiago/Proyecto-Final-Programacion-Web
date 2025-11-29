package co.edu.usco.agrotrack.controller;

import org.springframework.security.authentication.AnonymousAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.GetMapping;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

@Controller
public class RootController {

    private static final Logger logger = LoggerFactory.getLogger(RootController.class);

    @GetMapping("/")
    public String redirigirSegunRol() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        logger.debug("RootController: authentication = {}", auth);
        if (auth == null || !auth.isAuthenticated() || auth instanceof AnonymousAuthenticationToken || "anonymousUser".equals(auth.getPrincipal())) {
            // Public home as agreed
            logger.debug("RootController: unauthenticated or anonymous -> home.html");
            return "redirect:/home.html";
        }

        for (GrantedAuthority ga : auth.getAuthorities()) {
            String role = ga.getAuthority();
            logger.debug("RootController: user has authority {}", role);
            if ("ROLE_ADMIN".equals(role)) {
                return "redirect:/admin.html";
            }
            if ("ROLE_EMPLEADO".equals(role)) {
                return "redirect:/empleado.html";
            }
            if ("ROLE_CONSULTA".equals(role)) {
                return "redirect:/consulta.html";
            }
        }

        // If no known role, send to home
        logger.debug("RootController: no matching role -> home.html");
        return "redirect:/home.html";
    }
}