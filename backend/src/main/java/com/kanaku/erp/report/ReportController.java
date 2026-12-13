package com.kanaku.erp.report;

import com.kanaku.erp.dto.ApiResponse;
import java.time.LocalDate;
import java.util.Map;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/reports")
public class ReportController {

    private final ReportService reportService;

    public ReportController(ReportService reportService) {
        this.reportService = reportService;
    }

    @GetMapping("/vessels/{vesselId}/summary")
    public ApiResponse<Map<String, Object>> summary(
            @PathVariable Long vesselId,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
        return ApiResponse.ok(reportService.vesselSummary(vesselId, from, to));
    }

    @GetMapping("/vessels/{vesselId}/monthly")
    public ApiResponse<Map<String, Object>> monthly(
            @PathVariable Long vesselId,
            @RequestParam(required = false) Integer year) {
        int y = year != null ? year : LocalDate.now().getYear();
        return ApiResponse.ok(reportService.monthlyReport(vesselId, y));
    }

    @GetMapping("/vessels/{vesselId}/yearly")
    public ApiResponse<Map<String, Object>> yearly(@PathVariable Long vesselId) {
        return ApiResponse.ok(reportService.yearlyReport(vesselId));
    }

    @GetMapping("/vessels/{vesselId}/trips.csv")
    public ResponseEntity<byte[]> csv(
            @PathVariable Long vesselId,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"kanaku-trips-" + vesselId + ".csv\"")
                .contentType(MediaType.parseMediaType("text/csv"))
                .body(reportService.exportTripsCsv(vesselId, from, to));
    }

    @GetMapping("/vessels/{vesselId}/trips.xlsx")
    public ResponseEntity<byte[]> xlsx(
            @PathVariable Long vesselId,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"kanaku-trips-" + vesselId + ".xlsx\"")
                .contentType(MediaType.parseMediaType("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"))
                .body(reportService.exportTripsXlsx(vesselId, from, to));
    }

    @GetMapping("/vessels/{vesselId}/trips.pdf")
    public ResponseEntity<byte[]> pdf(
            @PathVariable Long vesselId,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"kanaku-trips-" + vesselId + ".pdf\"")
                .contentType(MediaType.APPLICATION_PDF)
                .body(reportService.exportTripsPdf(vesselId, from, to));
    }
}
