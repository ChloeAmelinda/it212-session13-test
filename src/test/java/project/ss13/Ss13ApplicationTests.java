package project.ss13;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.transaction.annotation.Transactional;
import project.ss13.controller.BookingController;
import project.ss13.controller.ManagementController;
import project.ss13.controller.OrderController;
import project.ss13.exception.GlobalExceptionHandler;
import project.ss13.model.*;
import project.ss13.repository.*;
import java.time.LocalDateTime;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import static org.hamcrest.Matchers.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@Transactional
class Ss13ApplicationTests {

    private MockMvc mockMvc;

    @Autowired
    private BookingController bookingController;

    @Autowired
    private OrderController orderController;

    @Autowired
    private ManagementController managementController;

    @Autowired
    private BranchRepository branchRepository;

    @Autowired
    private RoomTypeRepository roomTypeRepository;

    @Autowired
    private RoomRepository roomRepository;

    @Autowired
    private ServiceItemRepository serviceItemRepository;

    private Branch branch;
    private RoomType vipType;
    private Room room;
    private ServiceItem beerItem;

    @BeforeEach
    void setUp() {
        // Setup Standalone MockMvc with Global Exception Handler
        mockMvc = MockMvcBuilders.standaloneSetup(bookingController, orderController, managementController)
                .setControllerAdvice(new GlobalExceptionHandler())
                .build();

        // Setup initial static configurations
        branch = Branch.builder()
                .name("Chung Cu X Karaoke Branch")
                .address("123 Nguyen Trai, HN")
                .phone("0987654321")
                .build();
        branch = branchRepository.save(branch);

        vipType = RoomType.builder()
                .name("VIP")
                .pricePerHour(200000.0)
                .build();
        vipType = roomTypeRepository.save(vipType);

        room = Room.builder()
                .name("VIP Room 99")
                .branch(branch)
                .roomType(vipType)
                .status("AVAILABLE")
                .build();
        room = roomRepository.save(room);

        beerItem = ServiceItem.builder()
                .name("Tiger Beer")
                .price(35000.0)
                .stock(50)
                .build();
        beerItem = serviceItemRepository.save(beerItem);
    }

    @Test
    void testEndToEndKaraokeWorkflow() throws Exception {
        // --- 1. Customer Books Room ---
        String bookingReq = String.format(
                "{\"branchId\":%d,\"roomId\":%d,\"customerName\":\"Nguyen Van A\",\"customerPhone\":\"0912345678\",\"bookingTime\":\"%s\"}",
                branch.getId(), room.getId(), LocalDateTime.now().plusHours(1)
        );

        String bookingResponse = mockMvc.perform(post("/api/bookings")
                        .header("X-User-Role", "CUSTOMER")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(bookingReq))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").exists())
                .andExpect(jsonPath("$.status", is("CONFIRMED")))
                .andReturn().getResponse().getContentAsString();

        Long bookingId = extractIdFromResponse(bookingResponse);

        // --- 2. Receptionist Checks In the Room ---
        mockMvc.perform(post("/api/bookings/" + bookingId + "/check-in")
                        .header("X-User-Role", "RECEPTIONIST"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status", is("CHECKED_IN")));

        // --- 3. Cashier/Receptionist Places POS Service Order for the Room ---
        String orderReq = String.format(
                "{\"bookingId\":%d,\"items\":[{\"serviceItemId\":%d,\"quantity\":10}]}",
                bookingId, beerItem.getId()
        );

        String orderResponse = mockMvc.perform(post("/api/orders")
                        .header("X-User-Role", "RECEPTIONIST")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(orderReq))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").exists())
                .andExpect(jsonPath("$.status", is("PENDING")))
                .andReturn().getResponse().getContentAsString();

        Long orderId = extractIdFromResponse(orderResponse);

        // Verify stock is depleted by 10 (50 -> 40)
        mockMvc.perform(get("/api/management/service-items"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].stock", is(40)));

        // --- 4. Staff Delivers POS Order ---
        mockMvc.perform(post("/api/orders/" + orderId + "/deliver")
                        .header("X-User-Role", "RECEPTIONIST"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status", is("DELIVERED")));

        // --- 5. Staff Performs Check-out and Generates Invoice ---
        mockMvc.perform(post("/api/bookings/" + bookingId + "/check-out")
                        .header("X-User-Role", "RECEPTIONIST"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.bookingId", is(bookingId.intValue())))
                .andExpect(jsonPath("$.roomName", is("VIP Room 99")))
                .andExpect(jsonPath("$.hoursPlayed", greaterThanOrEqualTo(0.25)))
                .andExpect(jsonPath("$.serviceCharge", is(35000.0 * 10))) // 10 beers * 35,000 = 350,000
                .andExpect(jsonPath("$.totalAmount", greaterThan(350000.0)));

        // Verify room state is now CLEANING
        mockMvc.perform(get("/api/management/rooms/branch/" + branch.getId()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].status", is("CLEANING")));

        // --- 6. Customer Pays Invoice ---
        String paymentReq = "{\"paymentMethod\":\"CASH\"}";

        mockMvc.perform(post("/api/bookings/" + bookingId + "/pay")
                        .header("X-User-Role", "RECEPTIONIST")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(paymentReq))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status", is("PAID")))
                .andExpect(jsonPath("$.paymentMethod", is("CASH")))
                .andExpect(jsonPath("$.paymentTime").exists());

        // Verify room state changes back to AVAILABLE after payment
        mockMvc.perform(get("/api/management/rooms/branch/" + branch.getId()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].status", is("AVAILABLE")));

        // --- 7. Admin Retrieves System Statistics Report ---
        mockMvc.perform(get("/api/management/reports/summary")
                        .header("X-User-Role", "ADMIN"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalRevenue", greaterThan(350000.0)))
                .andExpect(jsonPath("$.serviceRevenue", is(350000.0)))
                .andExpect(jsonPath("$.activeCheckInsCount", is(0)))
                .andExpect(jsonPath("$.occupiedRooms", is(0)));
    }

    @Test
    void testUnauthorizedRoleAccess() throws Exception {
        mockMvc.perform(post("/api/bookings/1/check-in")
                        .header("X-User-Role", "CUSTOMER"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message", containsString("Receptionist or Admin role required")));
    }

    private Long extractIdFromResponse(String response) {
        Pattern pattern = Pattern.compile("\"id\"\\s*:\\s*(\\d+)");
        Matcher matcher = pattern.matcher(response);
        if (matcher.find()) {
            return Long.parseLong(matcher.group(1));
        }
        throw new RuntimeException("Could not extract ID from response: " + response);
    }
}
