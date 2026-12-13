package com.kanaku.erp.security;

import com.kanaku.erp.config.AppProperties;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import jakarta.annotation.PostConstruct;
import java.security.KeyFactory;
import java.security.KeyPair;
import java.security.KeyPairGenerator;
import java.security.PrivateKey;
import java.security.PublicKey;
import java.security.spec.PKCS8EncodedKeySpec;
import java.security.spec.X509EncodedKeySpec;
import java.time.Instant;
import java.util.Arrays;
import java.util.Base64;
import java.util.Date;
import java.util.List;
import java.util.UUID;
import org.springframework.core.env.Environment;
import org.springframework.stereotype.Service;

@Service
public class JwtService {

    private final AppProperties props;
    private final Environment env;
    private PrivateKey privateKey;
    private PublicKey publicKey;

    public JwtService(AppProperties props, Environment env) {
        this.props = props;
        this.env = env;
    }

    @PostConstruct
    void init() {
        String privPem = props.getJwt().getPrivateKeyPem();
        String pubPem = props.getJwt().getPublicKeyPem();
        boolean isProd = Arrays.asList(env.getActiveProfiles()).contains("prod");

        if ((privPem == null || privPem.isBlank()) || (pubPem == null || pubPem.isBlank())) {
            if (isProd) {
                throw new IllegalStateException("JWT_PRIVATE_KEY_PEM and JWT_PUBLIC_KEY_PEM must be set in production.");
            }
            try {
                KeyPairGenerator gen = KeyPairGenerator.getInstance("RSA");
                gen.initialize(2048);
                KeyPair pair = gen.generateKeyPair();
                this.privateKey = pair.getPrivate();
                this.publicKey = pair.getPublic();
                return;
            } catch (Exception ex) {
                throw new IllegalStateException("Failed to generate dev RSA keypair", ex);
            }
        }

        try {
            byte[] privBytes = decodePem(privPem);
            byte[] pubBytes = decodePem(pubPem);
            KeyFactory kf = KeyFactory.getInstance("RSA");
            this.privateKey = kf.generatePrivate(new PKCS8EncodedKeySpec(privBytes));
            this.publicKey = kf.generatePublic(new X509EncodedKeySpec(pubBytes));
        } catch (Exception ex) {
            throw new IllegalStateException("Invalid RSA PEM keys for JWT", ex);
        }
    }

    private byte[] decodePem(String pem) {
        String cleaned = pem
                .replace("\\n", "\n")
                .replaceAll("-----BEGIN [^-]+-----", "")
                .replaceAll("-----END [^-]+-----", "")
                .replaceAll("\\s+", "");
        return Base64.getDecoder().decode(cleaned);
    }

    public String issueAccessToken(Long actorId, String realm, Long ownerUserId, List<String> roles) {
        Instant now = Instant.now();
        Instant exp = now.plusSeconds(props.getJwt().getAccessTtlSeconds());
        var builder = Jwts.builder()
                .header().keyId(props.getJwt().getKeyId()).and()
                .id(UUID.randomUUID().toString())
                .issuer(props.getJwt().getIssuer())
                .subject(realm + ":" + actorId)
                .issuedAt(Date.from(now))
                .expiration(Date.from(exp))
                .claim("uid", actorId)
                .claim("realm", realm)
                .claim("roles", roles);
        if (ownerUserId != null) {
            builder.claim("ownerUserId", ownerUserId);
        }
        return builder.signWith(privateKey, Jwts.SIG.RS256).compact();
    }

    public Claims parseAndVerify(String token) {
        return Jwts.parser()
                .verifyWith(publicKey)
                .requireIssuer(props.getJwt().getIssuer())
                .build()
                .parseSignedClaims(token)
                .getPayload();
    }
}
