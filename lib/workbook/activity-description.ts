export type ActivityDescription = {
  noun: string;
  title: string;
  details: string[];
  table?: {
    caption: string;
    columns: string[];
    rows: string[][];
  };
};
