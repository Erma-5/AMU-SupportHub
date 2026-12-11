import { Module } from '@nestjs/common';
import { ClassifierService } from './classifier.service';
import { LocalClassifierAdapter } from './local-classifier.adapter';
import { OpenAIClassifierAdapter } from './openai-classifier.adapter';

@Module({
  providers: [ClassifierService, LocalClassifierAdapter, OpenAIClassifierAdapter],
  exports: [ClassifierService],
})
export class ClassifierModule {}
