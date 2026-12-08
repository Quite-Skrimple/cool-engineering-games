package edu.arizona.engagement.repository;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

import edu.arizona.engagement.model.entity.LibraryEntry;

public interface LibraryEntryRepository extends JpaRepository<LibraryEntry, Long> {

    List<LibraryEntry> findByUserId(Long userId);

    boolean existsByUserIdAndGameId(Long userId, Long gameId);

    void deleteByUserIdAndGameId(Long userId, Long gameId);

    @Modifying
    @Query("delete from LibraryEntry e where e.gameId = :gameId")
    int removeByGameId(Long gameId);

    @Modifying
    @Query("delete from LibraryEntry e where e.userId = :userId")
    int removeByUserId(Long userId);
}
