import type { MDXComponents } from 'mdx/types';
import { Link } from 'react-router';
import { Callout, Cheatsheet, LevelBadge } from './Callout';
import { EventLoopViz } from './EventLoopViz';
import { Exercise } from './Exercise';
import { Playground } from './Playground';
import { Predict } from './Predict';
import { Quiz } from './Quiz';
import { CacheTimeline } from './viz/CacheTimeline';
import { DebounceViz } from './viz/DebounceViz';
import { Flow } from './viz/Flow';
import { MemoryGraph } from './viz/MemoryGraph';
import { PromiseStates } from './viz/PromiseStates';
import { PrototypeChain } from './viz/PrototypeChain';
import { RenderPipeline } from './viz/RenderPipeline';
import { ScopeChain } from './viz/ScopeChain';
import { Sequence } from './viz/Sequence';
import { ThrashingViz } from './viz/ThrashingViz';
import { UrlAnatomy } from './viz/UrlAnatomy';
import { FiberTree } from './viz/FiberTree';
import { HookList } from './viz/HookList';
import { JsxCompiler } from './viz/JsxCompiler';
import { LayoutPlayground } from './viz/LayoutPlayground';
import { RerenderTree } from './viz/RerenderTree';
import { Specificity } from './viz/Specificity';
import { StackingViz } from './viz/StackingViz';
import { TypeSets } from './viz/TypeSets';

export const mdxComponents: MDXComponents = {
  Callout,
  Cheatsheet,
  Level: LevelBadge,
  EventLoopViz,
  CacheTimeline,
  DebounceViz,
  Flow,
  MemoryGraph,
  PromiseStates,
  PrototypeChain,
  RenderPipeline,
  ScopeChain,
  Sequence,
  ThrashingViz,
  UrlAnatomy,
  FiberTree,
  HookList,
  JsxCompiler,
  LayoutPlayground,
  RerenderTree,
  Specificity,
  StackingViz,
  TypeSets,
  Exercise,
  Playground,
  Predict,
  Quiz,
  a: ({ href = '', children, ...rest }) =>
    href.startsWith('/') ? (
      <Link to={href}>{children}</Link>
    ) : (
      <a href={href} target={href.startsWith('#') ? undefined : '_blank'} rel="noreferrer" {...rest}>
        {children}
      </a>
    ),
  table: (props) => (
    <div className="table-wrap">
      <table {...props} />
    </div>
  ),
};
