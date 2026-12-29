import { ApiProperty } from '@nestjs/swagger';
import { IsInt, Min } from 'class-validator';

export class CreateWordListItemDto {
    @ApiProperty({ example: 1 })
    @IsInt()
    @Min(1)
    word_list_id!: number;

    @ApiProperty({ example: 1 })
    @IsInt()
    @Min(1)
    word_id!: number;
}