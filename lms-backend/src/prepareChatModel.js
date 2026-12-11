import { prepareChatModel } from './chatSemanticModel.js'

try {
  await prepareChatModel()
  console.log('Local chatbot model is ready.')
} catch (error) {
  console.error('Could not prepare the local chatbot model.', error.cause?.code ?? error.message)
  process.exitCode = 1
}
