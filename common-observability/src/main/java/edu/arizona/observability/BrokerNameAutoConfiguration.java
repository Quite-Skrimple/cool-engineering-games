package edu.arizona.observability;

import org.springframework.boot.autoconfigure.AutoConfiguration;
import org.springframework.boot.autoconfigure.condition.ConditionalOnClass;
import org.springframework.context.annotation.Bean;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;

import brave.Span;
import brave.handler.MutableSpan;
import brave.handler.SpanHandler;
import brave.propagation.TraceContext;

/**
 * Names the other end of every JMS send and receive, so the trace viewer's dependency diagram shows the
 * broker standing between the services that publish and the services that consume.
 */
@AutoConfiguration
@ConditionalOnClass(SpanHandler.class)
public class BrokerNameAutoConfiguration {

    static final String BROKER = "artemis";

    @Bean
    @Order(Ordered.HIGHEST_PRECEDENCE)
    SpanHandler nameTheBroker() {
        return new SpanHandler() {
            @Override
            public boolean end(TraceContext context, MutableSpan span, Cause cause) {
                if (span.kind() == Span.Kind.PRODUCER || span.kind() == Span.Kind.CONSUMER) {
                    span.remoteServiceName(BROKER);
                }
                return true;
            }
        };
    }
}
