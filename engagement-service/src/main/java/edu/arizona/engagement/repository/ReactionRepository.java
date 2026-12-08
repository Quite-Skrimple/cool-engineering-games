package edu.arizona.engagement.repository;

import java.util.List;
import java.util.Optional;

import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

import edu.arizona.engagement.model.entity.Reaction;

public interface ReactionRepository extends JpaRepository<Reaction, Long> {

    List<Reaction> findByGameId(Long gameId);

    List<Reaction> findByGameId(Long gameId, Pageable pageable);

    Optional<Reaction> findByUserIdAndGameId(Long userId, Long gameId);

    boolean existsByUserIdAndGameId(Long userId, Long gameId);

    @Modifying
    @Query("delete from Reaction e where e.gameId = :gameId")
    int removeByGameId(Long gameId);

    @Modifying
    @Query("delete from Reaction e where e.userId = :userId")
    int removeByUserId(Long userId);
}
