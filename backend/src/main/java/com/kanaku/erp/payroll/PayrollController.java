package com.kanaku.erp.payroll;

import com.kanaku.erp.dto.ApiResponse;
import com.kanaku.erp.payroll.PayrollService.*;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/vessels/{vesselId}/payroll")
public class PayrollController {

    private final PayrollService payrollService;

    public PayrollController(PayrollService payrollService) {
        this.payrollService = payrollService;
    }

    @GetMapping("/salaries")
    public ApiResponse<List<SalaryResponse>> listSalaries(
            @PathVariable Long vesselId,
            @RequestParam(required = false) String month) {
        return ApiResponse.ok(payrollService.listSalaries(vesselId, month));
    }

    @PutMapping("/salaries")
    public ApiResponse<SalaryResponse> upsertSalary(
            @PathVariable Long vesselId,
            @Valid @RequestBody SalaryRequest req) {
        return ApiResponse.ok(payrollService.upsertSalary(vesselId, req));
    }

    @PostMapping("/salaries/{salaryId}/approve")
    public ApiResponse<SalaryResponse> approveSalary(
            @PathVariable Long vesselId,
            @PathVariable Long salaryId) {
        return ApiResponse.ok(payrollService.approveSalary(vesselId, salaryId));
    }

    @GetMapping("/transfers")
    public ApiResponse<List<TransferResponse>> listTransfers(@PathVariable Long vesselId) {
        return ApiResponse.ok(payrollService.listTransfers(vesselId));
    }

    @PostMapping("/transfers")
    public ApiResponse<TransferResponse> recordTransfer(
            @PathVariable Long vesselId,
            @Valid @RequestBody TransferRequest req) {
        return ApiResponse.ok(payrollService.recordTransfer(vesselId, req));
    }

    @GetMapping("/audit")
    public ApiResponse<List<AuditResponse>> listAudit(@PathVariable Long vesselId) {
        return ApiResponse.ok(payrollService.listAudit(vesselId));
    }
}
