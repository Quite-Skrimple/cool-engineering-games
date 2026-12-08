package edu.arizona.engagement.service;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import edu.arizona.engagement.repository.CommentRepository;
import edu.arizona.engagement.repository.LibraryEntryRepository;
import edu.arizona.engagement.repository.ReactionRepository;

/** Removes engagement data that points at something that no longer exists. */
@Service
public class EngagementCleanupService {

    public record Removed(int comments, int reactions, int libraryEntries) {
    }

    private final CommentRepository commentRepository;
    private final ReactionRepository reactionRepository;
    private final LibraryEntryRepository libraryEntryRepository;

    public EngagementCleanupService(CommentRepository commentRepository, ReactionRepository reactionRepository,
            LibraryEntryRepository libraryEntryRepository) {
        this.commentRepository = commentRepository;
        this.reactionRepository = reactionRepository;
        this.libraryEntryRepository = libraryEntryRepository;
    }

    @Transactional
    public Removed removeForGame(Long gameId) {
        return new Removed(
                commentRepository.removeByGameId(gameId),
                reactionRepository.removeByGameId(gameId),
                libraryEntryRepository.removeByGameId(gameId));
    }

    @Transactional
    public Removed removeForUser(Long userId) {
        return new Removed(
                commentRepository.removeByUserId(userId),
                reactionRepository.removeByUserId(userId),
                libraryEntryRepository.removeByUserId(userId));
    }
}
