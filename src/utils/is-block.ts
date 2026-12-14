import type { BlockType, DiagramNode, NodeType } from '@/types';

export const isBlockType = (type: NodeType): type is BlockType => type !== 'note' && type !== 'group';

export const isBlock = (node: DiagramNode): node is DiagramNode & { type: BlockType } => isBlockType(node.type);
