
const playlistDataSchema = {
    type: "object",
    properties: {
        title: { type: "string", default: "Playlist" },
        autoplay: { type: "boolean", default: true },
        loop: { type: "integer", default: -1 },
        speed: { type: "number" },
        controls: { type: "boolean" },
        playing: { type: "integer" },
        onStop: {
            type: "object",
            properties: {
                goBack: { type: "boolean" }
            }
        },
        media: {
            type: "array",
            items: {
                type: "object",
                properties: {
                    type: { type: "string", enum: ["video", "audio", "image"], default: "video"},
                    url: { type: "string" },
                    poster: { type: "string" },
                    banner: { type: "string" },
                    title: { type: "string" },
                    duration: { type: "number" },
                    start: { type: "string", default: '0:00' },
                    end: { type: "string", default: '' },
                    speed: { type: "number" },
                    controls: { type: "boolean" },
                    loop: { type: "integer" }
                },
                required: ["type", "url", "title"]
            }
        }
    },
    required: ["media"]
};

