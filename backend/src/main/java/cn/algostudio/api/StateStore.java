package cn.algostudio.api;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.annotation.PreDestroy;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.SQLException;
import java.util.LinkedHashMap;
import java.util.Map;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/** A single, serialized SQLite writer keeps memory and thread use predictable. */
@Component
public final class StateStore implements AutoCloseable {
    private final Connection db;
    private final ObjectMapper json;

    public StateStore(@Value("${algo.data}") String directory, ObjectMapper json)
            throws IOException, SQLException {
        this.json = json;
        var file = Files.createDirectories(Path.of(directory).toAbsolutePath()).resolve("studio.db");
        db = DriverManager.getConnection("jdbc:sqlite:" + file);
        try (var statement = db.createStatement()) {
            statement.execute("PRAGMA busy_timeout=3000");
            statement.execute("PRAGMA journal_mode=WAL");
            statement.execute("PRAGMA synchronous=FULL");
            statement.execute("PRAGMA cache_size=-1024");
            statement.executeUpdate("""
                    CREATE TABLE IF NOT EXISTS studio_state (
                        key TEXT PRIMARY KEY NOT NULL,
                        value TEXT NOT NULL,
                        updated_at INTEGER NOT NULL
                    )
                    """);
        } catch (SQLException ex) {
            db.close();
            throw ex;
        }
    }

    public synchronized Map<String, JsonNode> all() throws SQLException, IOException {
        var entries = new LinkedHashMap<String, JsonNode>();
        try (var statement = db.prepareStatement("SELECT key, value FROM studio_state ORDER BY key");
             var rows = statement.executeQuery()) {
            while (rows.next()) entries.put(rows.getString(1), json.readTree(rows.getString(2)));
        }
        return entries;
    }

    public synchronized void put(String key, JsonNode value) throws SQLException, IOException {
        valid(key);
        try (var upsert = db.prepareStatement("""
                INSERT INTO studio_state (key, value, updated_at) VALUES (?, ?, ?)
                ON CONFLICT(key) DO UPDATE SET value=excluded.value, updated_at=excluded.updated_at
                """)) {
            upsert.setString(1, key);
            upsert.setString(2, json.writeValueAsString(value));
            upsert.setLong(3, System.currentTimeMillis());
            upsert.executeUpdate();
        }
    }

    public synchronized void remove(String key) throws SQLException {
        valid(key);
        try (var delete = db.prepareStatement("DELETE FROM studio_state WHERE key=?")) {
            delete.setString(1, key);
            delete.executeUpdate();
        }
    }

    private static void valid(String key) {
        if (!key.matches("[A-Za-z0-9_.-]{1,128}") || key.equals("__proto__")
                || key.equals("prototype") || key.equals("constructor")) {
            throw new IllegalArgumentException("无效的存储键名");
        }
    }

    @PreDestroy
    @Override
    public synchronized void close() throws SQLException {
        db.close();
    }
}
