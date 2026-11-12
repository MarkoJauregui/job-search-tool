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

// Each pipe checks its piece of the request before the method runs, so the
// methods only ever see valid input.
@Controller('pipeline')
export class PipelineController {
  constructor(private readonly pipeline: PipelineService) {}

  // GET /pipeline            every tracked posting
  // GET /pipeline?status=applied
  @Get()
  list(
    @Query(new ZodValidationPipe(listPipelineQuerySchema))
    query: ListPipelineQuery,
  ): Promise<PipelineEntryView[]> {
    return this.pipeline.list(query);
  }

  // PATCH /pipeline/408   { "status": "applied", "changedOn": "2026-11-11" }
  // PATCH /pipeline/408   { "notes": "Recruiter replied" }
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
