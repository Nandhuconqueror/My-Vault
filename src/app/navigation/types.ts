export type MainTabParamList = {
  Home: undefined;
  Cards: undefined;
  Documents: undefined;
  Calendar: undefined;
  Profile: undefined;
};

export type RootStackParamList = {
  MainTabs: undefined;
  AddEditCard: { cardId?: string } | undefined;
  CardDetail: { cardId: string };
  AddEditDocument: { documentId?: string } | undefined;
  DocumentDetail: { documentId: string };
  Payments: undefined;
  AddEditPayment: { occurrenceId?: string } | undefined;
  PaymentDetail: { occurrenceId: string };
  AddEditEvent: { eventId?: string; initialDate?: string } | undefined;
  EventDetail: { eventId: string };
  Reminders: undefined;
  Settings: undefined;
  BackupRestore: undefined;
  DocumentUploads: undefined;
  AddDocumentUpload: { uploadId?: string } | undefined;
  About: undefined;
};
