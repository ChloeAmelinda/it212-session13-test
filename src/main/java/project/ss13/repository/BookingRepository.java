package project.ss13.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import project.ss13.model.Booking;
import java.util.List;

@Repository
public interface BookingRepository extends JpaRepository<Booking, Long> {
    List<Booking> findByStatus(String status);
    List<Booking> findByCustomerPhone(String customerPhone);
    List<Booking> findByRoomIdAndStatusIn(Long roomId, List<String> statuses);
}
