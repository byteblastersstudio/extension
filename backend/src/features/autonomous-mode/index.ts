/**
 * Autonomous Mode Feature - Main Export
 *
 * Exports all autonomous mode components for easy importing
 */

export { AutonomousModeManager } from './AutonomousModeManager.js';
export { ContextManager } from './ContextManager.js';
export { URLStrategyRegistry } from './URLStrategyRegistry.js';

export {
    BaseExtractor,
    ContentQualityAssessor,
    GenericWebExtractor,
    DEFAULT_EXTRACTION_CONFIG,
} from './extractors/index.js';

export type {
    ExtractedContent,
    QualityMetrics,
    ExtractionConfig,
    ContextState,
    CachedContext,
    AutonomousModeSettings,
    URLPattern,
    IExtractor,
    AutonomousContextPayload,
    AutonomousEvent,
} from './types.js';

export { StorageKeys, AutonomousEventType } from './types.js';
