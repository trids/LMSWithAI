import { fileURLToPath } from 'node:url'

const modelId = 'Xenova/bge-small-en-v1.5'
const cacheDir = fileURLToPath(new URL('../.chat-model/', import.meta.url))
let pending

async function loadModel(download) {
  const { pipeline } = await import('@huggingface/transformers')
  return pipeline('feature-extraction', modelId, {
    cache_dir: cacheDir,
    device: 'cpu',
    dtype: 'q8',
    local_files_only: !download,
    session_options: { intraOpNumThreads: 2, interOpNumThreads: 1 },
  })
}

export async function prepareChatModel() {
  const model = await loadModel(true)
  await model.dispose()
}

export async function embedChatTexts(texts) {
  pending ??= loadModel(false).catch((error) => {
    pending = undefined
    throw error
  })
  const model = await pending
  const output = await model(texts, { pooling: 'cls', normalize: true })
  return output.tolist()
}
