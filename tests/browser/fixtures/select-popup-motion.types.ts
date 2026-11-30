import type {
  AutoCompleteProps, AutoCompleteSemanticInfo, SelectProps, SelectSemanticInfo
} from '@woodger/antd';

type MotionKeys = 'animation' | 'transitionName' | 'choiceTransitionName';
type Names = { animation?: string; transitionName?: string; choiceTransitionName?: string };
type Equal<Left, Right> = (<Value>() => Value extends Left ? 1 : 2) extends
  (<Value>() => Value extends Right ? 1 : 2) ? true : false;
type Assert<Value extends true> = Value;

export type SelectPopupMotionTypeAssertions = [
  Assert<Equal<Pick<SelectProps, MotionKeys>, Names>>,
  Assert<Equal<Pick<AutoCompleteProps, MotionKeys>, Names>>,
  Assert<Equal<Pick<SelectSemanticInfo['props'], MotionKeys>, Names>>,
  Assert<Equal<Pick<AutoCompleteSemanticInfo['props'], MotionKeys>, Names>>
];
