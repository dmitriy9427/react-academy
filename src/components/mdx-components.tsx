import type { MDXComponents } from 'mdx/types';
import { Link } from 'react-router';
import { Callout, Cheatsheet, LevelBadge } from './Callout';
import { EventLoopViz } from './EventLoopViz';
import { Exercise } from './Exercise';
import { Lab } from './Lab';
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
import { CiCanary, CiGraph, CiPrPreview, CiRuns } from './viz/ci/CiViews';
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
import { ControlModes } from './viz/app/ControlModes';
import { CompoundTree } from './viz/app/CompoundTree';
import { SlotMerge } from './viz/app/SlotMerge';
import { PortalBubbling } from './viz/app/PortalBubbling';
import { LoadWaterfall } from './viz/app/LoadWaterfall';
import { StatePlacement } from './viz/app/StatePlacement';
import { SelectorRerenders } from './viz/app/SelectorRerenders';
import { TimeTravel } from './viz/app/TimeTravel';
import { QueryCacheViz } from './viz/app/QueryCacheViz';
import { StateMachineViz } from './viz/app/StateMachineViz';
import { FormRenders } from './viz/app/FormRenders';
import { SchemaPlayground } from './viz/app/SchemaPlayground';
import { ActionTimeline } from './viz/app/ActionTimeline';
import { NavTimeline } from './viz/routing/NavTimeline';
import { RouteMatcher } from './viz/routing/RouteMatcher';
import { LongTaskViz } from './viz/perf/LongTaskViz';
import { RenderProfiler } from './viz/perf/RenderProfiler';
import { VirtualListViz } from './viz/perf/VirtualListViz';
import { WebVitalsViz } from './viz/perf/WebVitalsViz';
import { RenderModes } from './viz/ssr/RenderModes';
import { FlightPayload } from './viz/ssr/FlightPayload';
import { NextCacheLayers } from './viz/ssr/NextCacheLayers';
import { A11yTree } from './viz/a11y/A11yTree';
import { RovingTabindex } from './viz/a11y/RovingTabindex';
import { ContrastChecker } from './viz/a11y/ContrastChecker';
import { LiveRegionViz } from './viz/a11y/LiveRegionViz';
import { TokenPlayground } from './viz/ds/TokenPlayground';
import { ExportsResolver } from './viz/ds/ExportsResolver';
import { ReleasePlan } from './viz/ds/ReleasePlan';
import { AutoWaitViz } from './viz/testing/AutoWaitViz';
import { CodeSteps } from './viz/testing/CodeSteps';
import { CoverageViz } from './viz/testing/CoverageViz';
import { EnvMatrix } from './viz/testing/EnvMatrix';
import { EventSequence } from './viz/testing/EventSequence';
import { FakeClockViz } from './viz/testing/FakeClockViz';
import { HoistViz } from './viz/testing/HoistViz';
import { MockAnatomy } from './viz/testing/MockAnatomy';
import { MockDebugger } from './viz/testing/MockDebugger';
import { MswFlow } from './viz/testing/MswFlow';
import { PixelDiff } from './viz/testing/PixelDiff';
import { PortsAdapters } from './viz/testing/PortsAdapters';
import { QueryMatrix } from './viz/testing/QueryMatrix';
import { QueryPriority } from './viz/testing/QueryPriority';
import { RefactorSafety } from './viz/testing/RefactorSafety';
import { ShrinkViz } from './viz/testing/ShrinkViz';
import { TddCycle } from './viz/testing/TddCycle';
import { TestDoubles } from './viz/testing/TestDoubles';
import { TestShapes } from './viz/testing/TestShapes';
import { EasingCurve } from './viz/anim/EasingCurve';
import { FlipViz } from './viz/anim/FlipViz';
import { SpringViz } from './viz/anim/SpringViz';
import { VectorViz } from './viz/math/VectorViz';
import { UnitCircle } from './viz/math/UnitCircle';
import { MatrixViz } from './viz/math/MatrixViz';
import { SpacesViz } from './viz/math/SpacesViz';
import { CurveViz } from './viz/math/CurveViz';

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
  CiRuns,
  CiGraph,
  CiPrPreview,
  CiCanary,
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
  ControlModes,
  CompoundTree,
  SlotMerge,
  PortalBubbling,
  LoadWaterfall,
  StatePlacement,
  SelectorRerenders,
  TimeTravel,
  QueryCacheViz,
  StateMachineViz,
  FormRenders,
  SchemaPlayground,
  ActionTimeline,
  NavTimeline,
  RouteMatcher,
  LongTaskViz,
  RenderProfiler,
  VirtualListViz,
  WebVitalsViz,
  RenderModes,
  FlightPayload,
  NextCacheLayers,
  A11yTree,
  RovingTabindex,
  ContrastChecker,
  LiveRegionViz,
  TokenPlayground,
  ExportsResolver,
  ReleasePlan,
  AutoWaitViz,
  CodeSteps,
  CoverageViz,
  EnvMatrix,
  EventSequence,
  FakeClockViz,
  HoistViz,
  MockAnatomy,
  MockDebugger,
  MswFlow,
  PixelDiff,
  PortsAdapters,
  QueryMatrix,
  QueryPriority,
  RefactorSafety,
  ShrinkViz,
  TddCycle,
  TestDoubles,
  TestShapes,
  EasingCurve,
  FlipViz,
  SpringViz,
  VectorViz,
  UnitCircle,
  MatrixViz,
  SpacesViz,
  CurveViz,
  Exercise,
  Lab,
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
