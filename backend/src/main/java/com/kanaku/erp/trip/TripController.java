package com.kanaku.erp.trip;

import com.kanaku.erp.dto.ApiResponse;
import com.kanaku.erp.trip.TripService.TripRequest;
import com.kanaku.erp.trip.TripService.TripResponse;
import jakarta.validation.Valid;
import java.util.List;
import java.util.Map;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1")
public class TripController {

    private final TripService tripService;

    public TripController(TripService tripService) {
        this.tripService = tripService;
    }

    @GetMapping("/vessels/{vesselId}/trips")
    public ApiResponse<List<TripResponse>> listByVessel(@PathVariable Long vesselId) {
        return ApiResponse.ok(tripService.listByVessel(vesselId));
    }

    @PostMapping("/vessels/{vesselId}/trips")
    public ApiResponse<TripResponse> create(@PathVariable Long vesselId, @Valid @RequestBody TripRequest req) {
        return ApiResponse.ok(tripService.create(vesselId, req));
    }

    @GetMapping("/trips/{tripId}")
    public ApiResponse<TripResponse> get(@PathVariable Long tripId) {
        return ApiResponse.ok(tripService.getById(tripId));
    }

    @PutMapping("/trips/{tripId}")
    public ApiResponse<TripResponse> update(@PathVariable Long tripId, @Valid @RequestBody TripRequest req) {
        return ApiResponse.ok(tripService.update(tripId, req));
    }

    @DeleteMapping("/trips/{tripId}")
    public ApiResponse<Map<String, Object>> delete(@PathVariable Long tripId) {
        tripService.delete(tripId);
        return ApiResponse.ok(Map.of("deleted", true));
    }

    public record AttendanceUpdateRequest(List<Long> crewMemberIds) {}

    @GetMapping("/trips/{tripId}/attendance")
    public ApiResponse<List<TripService.TripCrewItem>> getAttendance(@PathVariable Long tripId) {
        return ApiResponse.ok(tripService.getAttendance(tripId));
    }

    @PutMapping("/trips/{tripId}/attendance")
    public ApiResponse<TripResponse> updateAttendance(
            @PathVariable Long tripId,
            @RequestBody AttendanceUpdateRequest req) {
        return ApiResponse.ok(tripService.updateAttendance(tripId, req.crewMemberIds()));
    }
}
