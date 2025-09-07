// Follow this setup guide to integrate the Deno language server with your editor:
// https://deno.land/manual/getting_started/setup_your_environment
// This enables autocomplete, go to definition, etc.
const corsHeaders = {
    'Access-Control-Allow-Origin': Deno.env.get('FETCHER_CORS') || '*',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type'
};
const corsResponseHeaders = {
    ...corsHeaders,
    'Content-Type': 'application/json'
};
console.log(`Function "browser-with-cors" up and running!`);
Deno.serve(async (req)=>{
    // This is needed if you're planning to invoke your function from a browser.
    if (req.method === 'OPTIONS') {
        return new Response('ok', {
            headers: corsHeaders
        });
    }
    try {
        const { url, method, body, cache } = await req.json();
        const data = await fetch(url, {
            method,
            body,
            cache
        }).then(async (res)=>{
            const { status, statusText, headers } = res;
            const text = await res.text();
            return {
                statusText,
                headers,
                status,
                text
            };
        });
        return new Response(JSON.stringify(data), {
            headers: corsResponseHeaders,
            status: 200
        });
    } catch (error) {
        const { status, statusText, message, headers } = error;
        const failure = {
            status,
            statusText,
            message,
            headers
        };
        return new Response(JSON.stringify(failure), {
            headers: corsResponseHeaders,
            status: 400
        });
    }
}) // To invoke:
;
