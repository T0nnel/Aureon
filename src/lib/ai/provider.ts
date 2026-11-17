export interface AIProvider {
  generateText(prompt: string, context?: any): Promise<string>;
  generateStructuredOutput<T>(prompt: string, schema: any, context?: any): Promise<T>;
  classify(text: string, categories: string[]): Promise<string>;
  summarize(text: string): Promise<string>;
  executeAgentTask(agent: any, task: any): Promise<any>;
}
