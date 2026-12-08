package edu.arizona.engagement.repository;

import java.util.List;

import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

import edu.arizona.engagement.model.entity.Comment;

public interface CommentRepository extends JpaRepository<Comment, Long> {

    List<Comment> findByGameId(Long gameId);

    List<Comment> findByGameId(Long gameId, Pageable pageable);

    @Modifying
    @Query("delete from Comment e where e.gameId = :gameId")
    int removeByGameId(Long gameId);

    @Modifying
    @Query("delete from Comment e where e.userId = :userId")
    int removeByUserId(Long userId);
}
