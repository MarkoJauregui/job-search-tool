import { Body, Controller, Get, Param, Patch, Query } from '@nestjs/common';
import { ZodValidationPipe } from '../common/zod-validation.pipe.js';
import {
  listPipelineQuerySchema,
  postingIdSchema,
  updatePipelineSchema,
  type ListPipelineQuery,
  type UpdatePipelineInput,
} from './pipeline.schema.js';
import { PipelineService, type PipelineEntryView } from './pipeline.service.js';

@Controller('pipeline')
export class PipelineController {
  constructor(private readonly pipeline: PipelineService) {}

  @Get()
  list(
    @Query(new ZodValidationPipe(listPipelineQuerySchema))
    query: ListPipelineQuery,
  ): Promise<PipelineEntryView[]> {
    return this.pipeline.list(query);
  }

  @Patch(':postingId')
  update(
    @Param('postingId', new ZodValidationPipe(postingIdSchema))
    postingId: number,
    @Body(new ZodValidationPipe(updatePipelineSchema))
    body: UpdatePipelineInput,
  ): Promise<PipelineEntryView> {
    return this.pipeline.update(postingId, body);
  }
}
