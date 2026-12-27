package cn.algostudio.api;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

/** No cookies, query-string secrets or static web server. Only the desktop session holds this key. */
@Component
@Order(Ordered.HIGHEST_PRECEDENCE + 1)
public final class SessionFilter extends OncePerRequestFilter {
    public static final int BODY_BYTES = 2 << 20;
    private final byte[] bearer;
    private final String protocol;

    public SessionFilter(@Value("${algo.token}") String token) {
        if (!token.matches("[A-Za-z0-9_-]{32,256}")) {
            throw new IllegalStateException("启动失败，请提供有效的临时会话密钥 ALGO_TOKEN");
        }
        bearer = ("Bearer " + token).getBytes(StandardCharsets.US_ASCII);
        protocol = "algo." + token;
    }

    String protocol() {
        return protocol;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest req, HttpServletResponse res, FilterChain chain)
            throws IOException, ServletException {
        res.setHeader("Cache-Control", "no-store");
        res.setHeader("X-Content-Type-Options", "nosniff");
        res.setHeader("X-Frame-Options", "DENY");
        boolean authorized = matches(bearer, req.getHeader("Authorization"));
        if (!authorized && "/api/debug".equals(req.getRequestURI())
                && "websocket".equalsIgnoreCase(req.getHeader("Upgrade"))) {
            authorized = matches(protocol.getBytes(StandardCharsets.US_ASCII),
                    req.getHeader("Sec-WebSocket-Protocol"));
        }
        if (!authorized) {
            refuse(res, 401, "会话凭据无效或已失效");
            return;
        }
        long size = req.getContentLengthLong();
        if (size > BODY_BYTES) {
            refuse(res, 413, "请求内容过大");
            return;
        }
        if (size < 0 && ("POST".equals(req.getMethod()) || "PUT".equals(req.getMethod()))) {
            refuse(res, 411, "请提供请求正文长度");
            return;
        }
        chain.doFilter(req, res);
    }

    private static boolean matches(byte[] expected, String value) {
        return value != null && MessageDigest.isEqual(expected, value.getBytes(StandardCharsets.US_ASCII));
    }

    private static void refuse(HttpServletResponse res, int code, String reason) throws IOException {
        res.setStatus(code);
        res.setContentType("application/json;charset=UTF-8");
        res.getWriter().write("{\"ok\":false,\"message\":\"" + reason + "\"}");
    }
}
