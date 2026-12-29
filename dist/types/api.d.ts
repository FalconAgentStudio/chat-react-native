export interface components {
    schemas: {
        AnswerAsSpeaks: "as_identity" | "on_behalf";
        ClientSession: {
            case_id?: string;
            case_type?: "case" | "deal" | "ticket" | "order" | "other";
            visitor_token?: string;
            visitor_id?: string;
            identity?: components["schemas"]["PublicSessionIdentity"];
            answering_identity?: components["schemas"]["ClientSessionAnsweringIdentity"];
            resumed?: boolean;
            resume_token?: string;
            session: string;
            conversation_id?: string;
            conversation: string;
            expiresAt: string;
            environment?: "dev" | "live";
        };
        ClientSessionAnsweringIdentity: {
            name: string;
            speaks: components["schemas"]["AnswerAsSpeaks"];
            headshot_url?: string;
        };
        ClientStreamTicket: {
            visitor_id?: string;
            visitor_token?: string;
            ticket: string;
            stream_url: string;
            expires_at: string;
        };
        ClientUpload: {
            upload_id: string;
            upload_url: string;
            expires_at: string;
            state: "quarantined" | "ready" | "consumed";
            synthetic: boolean;
        };
        FontDelivery: {
            family?: string;
            heading?: string;
            css: string;
            urls: string[];
        };
        PipelineWebChatBubble: {
            corner: "left" | "right";
            x: number;
            y: number;
            icon: "chat_bubble" | "forum" | "sms" | "headset_mic" | "help" | "auto_awesome" | "favorite";
            open_after_seconds: number | null;
        };
        PublicChatAnsweringIdentity: {
            name: string;
            speaks: components["schemas"]["AnswerAsSpeaks"];
            headshot_url?: string;
        };
        PublicChatComposition: {
            skin: components["schemas"]["PublicWidgetSkin"];
            company_theme: {
                light: {
                    [key: string]: string;
                };
                dark: {
                    [key: string]: string;
                };
            };
            greeting: string;
            suggested_questions: string[];
            accept_audio?: boolean;
            upload_max_bytes?: number;
            audio_max_bytes?: number;
            accept_images: boolean;
            share_page_context: boolean;
            bot_protection: boolean;
            who_can_use: "anyone" | "signed_in" | "invited";
            sign_in_method: "none" | "openid_connect" | "signed_links";
            identity: "optional" | "required";
            synthetic: boolean;
            analytics: components["schemas"]["WidgetAnalytics"];
            answering_identity?: components["schemas"]["PublicChatAnsweringIdentity"];
            voice?: components["schemas"]["PublicChatVoice"];
            web_chat?: components["schemas"]["PublicWebChat"];
        };
        PublicChatVoice: {
            recording_notice_available?: boolean;
            text_only_available?: boolean;
            available: boolean;
            default_voice: "feminine" | "masculine";
            choices: ("feminine" | "masculine")[];
            max_seconds?: number;
        };
        PublicSessionIdentity: {
            state: "anonymous";
            actor_id: null;
            proof: "none";
            synthetic: true;
        } | {
            state: "established";
            actor_id: string;
            proof: "signed_invitation" | "signed_site_token" | "openid_connect" | "message_key";
            synthetic: true;
        };
        PublicWebChat: {
            chat_key: string;
            greeting: string;
            title: string;
            subtitle: string;
            placeholder: string;
            suggested_questions: string[];
            reply_style: "stream" | "whole";
            continue_days: number;
            appearance: "bubble" | "inline";
            bubble: components["schemas"]["PipelineWebChatBubble"];
            main_color: string | null;
            icon_color: string | null;
            main_gradient?: components["schemas"]["WebChatMainGradient"] | null;
            color_mode?: "device" | "light" | "dark" | null;
            background_color?: string | null;
            skin?: components["schemas"]["WebChatSkin"] | null;
            threads?: "one" | "many";
            max_threads?: number | null;
            allow_downloads?: boolean;
            allow_page_recorders?: boolean;
            waiting_messages?: string[];
            attachments: ("images" | "audio" | "pdfs" | "documents")[];
        };
        PublicWidgetSkin: {
            start_from: "company" | "falcon";
            mode: "device" | "light" | "dark";
            light: {
                accent: string;
                window: string;
                text: string;
                message: string;
                visitor_message: string;
            };
            dark: {
                accent: string;
                window: string;
                text: string;
                message: string;
                visitor_message: string;
            };
            font: "inter" | "system" | "brand";
            corners: "square" | "rounded" | "pill";
            launcher: {
                style: "bubble" | "pill" | "hidden";
                corner: "bottom_left" | "bottom_right";
                offset_px: number;
                label: string;
            };
            header: {
                title: string;
                show_avatar: boolean;
            };
            powered_by_falcon: boolean;
            revision: string;
            synthetic: boolean;
            remember_window_position: boolean;
            brand_font?: components["schemas"]["FontDelivery"];
        };
        VoiceSession: {
            readonly google_voice_refused?: boolean;
            text_only?: boolean;
            readonly recording_interval_ms?: number;
            recording_notice?: string;
            record_with?: "provider" | "browser";
            message_url?: string;
            voice_session: string;
            conversation: string;
            state: "ready" | "live" | "ended";
            voice: "feminine" | "masculine";
            relay: {
                url: string;
                ticket: string;
                transport?: "ws" | "mqtt";
                client_id?: string;
                up?: string;
                down?: string;
                token?: string;
                expires_at: string;
            } | null;
            audio: {
                encoding: "pcm16";
                sample_rate: 24000;
                channels: 1;
            };
            max_seconds: number;
            seconds_used: number;
            ended_reason: "ended_by_person" | "length_limit" | "spend_limit" | "not_allowed" | "unavailable" | "idle" | "disconnected" | null;
            started_at: string;
            ended_at: string | null;
            synthetic?: boolean;
        };
        VoiceTurnDetection: {
            type?: "server_vad" | "semantic_vad";
            threshold?: number;
            silence_duration_ms?: number;
            prefix_padding_ms?: number;
            eagerness?: "auto" | "low" | "medium" | "high";
            interrupt_response?: boolean;
            start_of_speech_sensitivity?: "low" | "high";
            end_of_speech_sensitivity?: "low" | "high";
            create_response?: boolean;
            idle_timeout_ms?: number;
        };
        VoiceWayInSettings: {
            record_calls?: boolean;
            recording_notice?: string;
            record_with?: "provider" | "browser";
            provider: "xai" | "openai" | "google" | "elevenlabs" | "vivix";
            reasoning_effort?: "none" | "minimal" | "low" | "medium" | "high" | "xhigh";
            speech_eagerness?: "low" | "medium" | "high";
            google_live_connection?: "direct" | "relay";
            google_idle_standby_seconds?: number;
            room_character_id?: string;
            room_network?: "trtc" | "agora";
            performances?: {
                name: string;
                speech?: string;
                action?: string;
                picture_id?: string;
            }[];
            video_input?: "off" | "shared" | "proactive";
            realtime_model_id?: string;
            turn_detection?: components["schemas"]["VoiceTurnDetection"];
            tool_ids?: string[];
            voice_id?: string;
            speed?: number;
            language?: "auto" | "en" | "fr" | "de" | "it" | "ja" | "ko" | "zh" | "es-MX" | "es-ES" | "pt-BR" | "pt-PT";
        };
        WebChatLauncherImage: {
            asset_id: string;
            alt: string;
            src?: string;
            width?: number;
            height?: number;
        };
        WebChatMainGradient: {
            to: string;
            angle: number;
        };
        WebChatPalette: {
            accent: string;
            window: string;
            text: string;
            message: string;
            visitor_message: string;
        };
        WebChatSkin: {
            light?: components["schemas"]["WebChatPalette"];
            dark?: components["schemas"]["WebChatPalette"];
            font?: "inter" | "system" | "brand";
            corners?: "square" | "rounded" | "pill";
            launcher_style?: "bubble" | "pill";
            launcher_label?: string;
            show_avatar?: boolean;
            window_size?: "compact" | "standard" | "tall";
            phone_full_screen?: boolean;
            header_style?: "solid" | "plain" | "gradient";
            message_style?: "bubbles" | "flat";
            shadow?: "none" | "soft" | "strong";
            launcher_image?: components["schemas"]["WebChatLauncherImage"];
        };
        WidgetAnalytics: {
            ga4: boolean;
            data_layer: boolean;
            include_message_text: boolean;
        };
    };
}
