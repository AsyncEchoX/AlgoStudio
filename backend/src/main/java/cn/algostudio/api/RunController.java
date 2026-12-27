package cn.algostudio.api;

import cn.algostudio.execution.ExecutionService;
import cn.algostudio.execution.Lab;
import java.util.Map;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/run")
public final class RunController {
    private final ExecutionService service;

    public RunController(ExecutionService service) {
        this.service = service;
    }

    @PostMapping public Lab.Response run(@RequestBody Lab.Request request) {
        return service.run(request, null);
    }

    @DeleteMapping public Map<String, Boolean> cancel() {
        service.cancel(null);
        return Map.of("ok", true);
    }
}
