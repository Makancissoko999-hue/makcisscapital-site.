// Sonde retirée : ne fait plus rien.
Deno.serve(() => new Response("Retirée", { status: 410 }));
