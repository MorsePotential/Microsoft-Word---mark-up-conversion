declare module 'markdown-it-task-lists' {
  import type MarkdownIt from 'markdown-it';

  interface TaskListsOptions {
    /** Enable task list items (default: true) */
    enabled?: boolean;
    /** Wrap checkbox in a label element (default: false) */
    label?: boolean;
    /** Add label after checkbox (default: false) */
    labelAfter?: boolean;
  }

  function taskLists(md: MarkdownIt, options?: TaskListsOptions): void;
  export = taskLists;
}
