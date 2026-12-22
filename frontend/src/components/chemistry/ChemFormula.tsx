import { useMemo } from 'react';
import katex from 'katex';
import 'katex/contrib/mhchem';
import { cn } from '@/lib/utils';

export interface ChemFormulaProps {
  formula: string;
  displayMode?: boolean;
  className?: string;
}

export function ChemFormula({ formula, displayMode = false, className }: ChemFormulaProps) {
  const html = useMemo(() => {
    try {
      return katex.renderToString(formula, {
        displayMode,
        throwOnError: false,
        strict: 'ignore',
        trust: false,
      });
    } catch {
      return '';
    }
  }, [formula, displayMode]);

  if (!html) {
    return <code className={cn('font-mono text-sm text-ink', className)}>{formula}</code>;
  }

  if (displayMode) {
    return (
      <div
        className={cn('chem-formula-block', className)}
        dangerouslySetInnerHTML={{ __html: html }}
      />
    );
  }

  return <span className={className} dangerouslySetInnerHTML={{ __html: html }} />;
}
