package com.kanaku.erp.security;

import com.kanaku.erp.entity.RoleEntity;
import com.kanaku.erp.entity.StaffMemberEntity;
import com.kanaku.erp.entity.StaffRoleEntity;
import com.kanaku.erp.entity.UserEntity;
import com.kanaku.erp.entity.UserRoleEntity;
import com.kanaku.erp.repository.RolePermissionRepository;
import com.kanaku.erp.repository.RoleRepository;
import com.kanaku.erp.repository.StaffMemberRepository;
import com.kanaku.erp.repository.StaffRoleRepository;
import com.kanaku.erp.repository.UserRepository;
import com.kanaku.erp.repository.UserRoleRepository;
import io.jsonwebtoken.Claims;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

@Component
public class JwtAuthenticationFilter extends OncePerRequestFilter {

    private final JwtService jwtService;
    private final UserRepository userRepo;
    private final StaffMemberRepository staffRepo;
    private final UserRoleRepository userRoleRepo;
    private final StaffRoleRepository staffRoleRepo;
    private final RoleRepository roleRepo;
    private final RolePermissionRepository rolePermRepo;

    public JwtAuthenticationFilter(
            JwtService jwtService,
            UserRepository userRepo,
            StaffMemberRepository staffRepo,
            UserRoleRepository userRoleRepo,
            StaffRoleRepository staffRoleRepo,
            RoleRepository roleRepo,
            RolePermissionRepository rolePermRepo) {
        this.jwtService = jwtService;
        this.userRepo = userRepo;
        this.staffRepo = staffRepo;
        this.userRoleRepo = userRoleRepo;
        this.staffRoleRepo = staffRoleRepo;
        this.roleRepo = roleRepo;
        this.rolePermRepo = rolePermRepo;
    }

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain filterChain) throws ServletException, IOException {

        String header = request.getHeader("Authorization");
        if (header == null || !header.startsWith("Bearer ")) {
            filterChain.doFilter(request, response);
            return;
        }

        String token = header.substring(7).trim();
        if (token.isEmpty()) {
            filterChain.doFilter(request, response);
            return;
        }

        try {
            Claims claims = jwtService.parseAndVerify(token);
            Long uid = claims.get("uid", Long.class);
            String realm = claims.get("realm", String.class);
            if (uid == null || realm == null) {
                filterChain.doFilter(request, response);
                return;
            }

            KanakuPrincipal principal = loadPrincipal(uid, realm);
            if (principal != null) {
                List<SimpleGrantedAuthority> authorities = new ArrayList<>();
                for (String role : principal.roles()) {
                    authorities.add(new SimpleGrantedAuthority("ROLE_" + role));
                }
                for (String perm : principal.permissions()) {
                    authorities.add(new SimpleGrantedAuthority(perm));
                }
                var auth = new UsernamePasswordAuthenticationToken(principal, null, authorities);
                SecurityContextHolder.getContext().setAuthentication(auth);
            }
        } catch (Exception ignored) {
            SecurityContextHolder.clearContext();
        }

        filterChain.doFilter(request, response);
    }

    private KanakuPrincipal loadPrincipal(Long uid, String realm) {
        if ("user".equals(realm)) {
            UserEntity user = userRepo.findById(uid).orElse(null);
            if (user == null) return null;
            List<Long> roleIds = userRoleRepo.findByUserIdAndRevokedAtIsNull(uid)
                    .stream().map(UserRoleEntity::getRoleId).toList();
            List<String> roleCodes = new ArrayList<>();
            if (roleIds.isEmpty()) {
                roleCodes.add("OWNER");
                roleRepo.findByCode("OWNER").ifPresent(r -> roleIds.add(r.getId()));
            } else {
                roleRepo.findAllById(roleIds).forEach(r -> roleCodes.add(r.getCode()));
            }
            Set<String> perms = roleIds.isEmpty()
                    ? Set.of()
                    : new HashSet<>(rolePermRepo.findPermissionCodesByRoleIds(roleIds));
            return new KanakuPrincipal(
                    user.getId(), "user", user.getId(),
                    roleCodes, perms,
                    user.getDisplayName(), user.getPhone(), user.getEmail()
            );
        } else if ("staff".equals(realm)) {
            StaffMemberEntity staff = staffRepo.findById(uid).orElse(null);
            if (staff == null || !staff.isActive()) return null;
            if (staff.getLockedUntil() != null && staff.getLockedUntil().isAfter(Instant.now())) {
                return null;
            }
            List<Long> roleIds = new ArrayList<>(staffRoleRepo.findByStaffIdAndRevokedAtIsNull(uid)
                    .stream().map(StaffRoleEntity::getRoleId).toList());
            List<String> roleCodes = new ArrayList<>();
            if (roleIds.isEmpty() && staff.getLegacyRole() != null) {
                String mapped = switch (staff.getLegacyRole().toLowerCase()) {
                    case "owner" -> "ADMIN";
                    case "developer" -> "DEVELOPER";
                    default -> "STAFF";
                };
                roleCodes.add(mapped);
                roleRepo.findByCode(mapped).ifPresent(r -> roleIds.add(r.getId()));
            } else {
                roleRepo.findAllById(roleIds).forEach(r -> roleCodes.add(r.getCode()));
            }
            Set<String> perms = roleIds.isEmpty()
                    ? Set.of()
                    : new HashSet<>(rolePermRepo.findPermissionCodesByRoleIds(roleIds));
            return new KanakuPrincipal(
                    staff.getId(), "staff", staff.getOwnerUserId(),
                    roleCodes, perms,
                    staff.getDisplayName(), staff.getPhone(), staff.getEmail()
            );
        }
        return null;
    }
}
