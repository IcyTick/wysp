import { Module } from '@nestjs/common';
import { TagsController, TasksController } from './tasks.controller';
import { TasksService } from './tasks.service';

@Module({ controllers: [TasksController, TagsController], providers: [TasksService] })
export class TasksModule {}
