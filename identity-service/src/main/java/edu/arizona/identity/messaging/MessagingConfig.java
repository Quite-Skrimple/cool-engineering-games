package edu.arizona.identity.messaging;

import java.util.Map;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.jms.support.converter.JacksonJsonMessageConverter;
import org.springframework.jms.support.converter.MessageConverter;
import org.springframework.jms.support.converter.MessageType;

@Configuration
public class MessagingConfig {

    public static final String USER_DELETED_TOPIC = "ceg.user.deleted";

    /**
     * Events travel as readable JSON text. The "_type" property names the event, not a Java class, so each
     * service can have its own copy of the record and they share no code.
     */
    @Bean
    public MessageConverter jsonMessageConverter() {
        JacksonJsonMessageConverter converter = new JacksonJsonMessageConverter();
        converter.setTargetType(MessageType.TEXT);
        converter.setTypeIdPropertyName("_type");
        converter.setTypeIdMappings(Map.of("UserDeleted", UserDeletedEvent.class));
        return converter;
    }
}
