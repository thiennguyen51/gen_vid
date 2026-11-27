import type { SceneProps } from '../_kit/types';
import { Banner } from '../_banner/Banner';
import type { Values } from './config';

export const Scene = (p: SceneProps<Values>) => <Banner fmt="finhub" {...p} />;
