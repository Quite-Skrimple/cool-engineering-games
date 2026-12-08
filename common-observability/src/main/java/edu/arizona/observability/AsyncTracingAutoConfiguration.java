package edu.arizona.observability;

import org.springframework.boot.autoconfigure.AutoConfiguration;
import org.springframework.boot.autoconfigure.condition.ConditionalOnClass;
import org.springframework.context.annotation.Bean;
import org.springframework.core.task.TaskDecorator;
import org.springframework.core.task.support.ContextPropagatingTaskDecorator;

import io.micrometer.context.ContextSnapshot;

/** Background work (publishing events, sending mail) stays part of the trace that caused it. */
@AutoConfiguration
@ConditionalOnClass(ContextSnapshot.class)
public class AsyncTracingAutoConfiguration {

    /** Spring Boot applies this to the executor behind {@code @Async}. */
    @Bean
    TaskDecorator tracePropagatingTaskDecorator() {
        return new ContextPropagatingTaskDecorator();
    }
}
