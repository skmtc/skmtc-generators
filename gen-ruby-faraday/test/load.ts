/// <reference no-default-lib="true" />
/// <reference lib="deno.worker" />

/**
 * A worker that loads one module, with no other module of the package
 * loaded before it, and posts the error, or `null` when the module loads.
 */
addEventListener('message', async (event) => {
  try {
    await import(String(event.data))
    postMessage(null)
  } catch (error) {
    postMessage(String(error))
  }
})
