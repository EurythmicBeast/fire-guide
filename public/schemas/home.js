
const homeDataSchema = {
    type: "object",
    properties: {
        category: { type: [ "string", "null" ], default: null },
        post: { type: [ "string", "null" ] },
        title: { type: "string" },
        markdown: { type: "string" },
        frame: { type: "string" },
        countdown: { type: "number" },
        redirect: { type: "string" },
        show: { type: "string" },
        generate: {
            type: ["object", "null"],
            properties: {
                context: { type: "string" },
                yaml: { type: "string" }
            }
        },
        storage: {
            anyOf: [
                {
                    type: ["array"],
                    items: {
                        type: ["object"],
                        properties: {
                            key: { type: "string" },
                            value: { anyOf: [
                                    playlistDataSchema,
                                    {type:"string"},
                                    {type:"null"}
                                ] },
                        },
                        required: ["key"]
                    }
                },
                {
                    type: ["object"],
                }
            ]
        }
    }
};
