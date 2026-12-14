#import <React/RCTBridgeModule.h>
@interface RCT_EXTERN_MODULE(BancadaFavourites, NSObject)
RCT_EXTERN_METHOD(favourites:(RCTPromiseResolveBlock)resolve rejecter:(RCTPromiseRejectBlock)reject)
RCT_EXTERN_METHOD(setFavourite:(nonnull NSNumber *)team enabled:(BOOL)enabled resolver:(RCTPromiseResolveBlock)resolve rejecter:(RCTPromiseRejectBlock)reject)
RCT_EXTERN_METHOD(reminders:(BOOL)enabled resolver:(RCTPromiseResolveBlock)resolve rejecter:(RCTPromiseRejectBlock)reject)
RCT_EXTERN_METHOD(reminderStatus:(RCTPromiseResolveBlock)resolve rejecter:(RCTPromiseRejectBlock)reject)
RCT_EXTERN_METHOD(alertTeams:(RCTPromiseResolveBlock)resolve rejecter:(RCTPromiseRejectBlock)reject)
RCT_EXTERN_METHOD(selectAlertTeam:(nonnull NSNumber *)team enabled:(BOOL)enabled resolver:(RCTPromiseResolveBlock)resolve rejecter:(RCTPromiseRejectBlock)reject)
RCT_EXTERN_METHOD(testPush:(RCTPromiseResolveBlock)resolve rejecter:(RCTPromiseRejectBlock)reject)
RCT_EXTERN_METHOD(setLanguage:(NSString *)code)
RCT_EXTERN_METHOD(refreshPush)
@end

#import <React/RCTViewManager.h>
@interface RCT_EXTERN_MODULE(BancadaPressManager, RCTViewManager)
RCT_EXPORT_VIEW_PROPERTY(publication, NSString)
RCT_EXPORT_VIEW_PROPERTY(onLoadState, RCTDirectEventBlock)
@end
