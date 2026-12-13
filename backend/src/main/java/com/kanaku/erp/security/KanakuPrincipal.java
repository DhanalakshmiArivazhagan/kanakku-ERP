package com.kanaku.erp.security;

import java.util.List;
import java.util.Set;

public record KanakuPrincipal(
        Long actorId,
        String realm,
        Long ownerUserId,
        List<String> roles,
        Set<String> permissions,
        String displayName,
        String phone,
        String email
) {
    public boolean isOwner() {
        return roles.contains("OWNER");
    }

    public boolean isCustomer() {
        return roles.contains("CUSTOMER");
    }

    public boolean isEmployee() {
        return roles.contains("EMPLOYEE");
    }

    public boolean isAdmin() {
        return roles.contains("ADMIN") || roles.contains("SUPER_ADMIN");
    }

    public boolean isSuperAdmin() {
        return roles.contains("SUPER_ADMIN");
    }

    public boolean isStaff() {
        return roles.contains("STAFF");
    }

    public boolean isDeveloper() {
        return roles.contains("DEVELOPER");
    }

    public boolean hasPermission(String permission) {
        return permissions.contains(permission);
    }

    public Long effectiveOwnerUserId() {
        return "user".equals(realm) ? actorId : ownerUserId;
    }
}
