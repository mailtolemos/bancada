require 'xcodeproj'
project = Xcodeproj::Project.open(File.expand_path('../../ios/bancada.xcodeproj', __dir__))
app = project.targets.find { |t| t.name == 'bancada' }
unless project.targets.any? { |t| t.name == 'BancadaScores' }
  group = project.main_group.new_group('Favourites','../native/Favourites')
  widget = project.new_target(:app_extension, 'BancadaScores', :ios, '17.0')
  shared = group.new_file('FavouriteStore.swift')
  app.source_build_phase.add_file_reference(shared)
  %w[FavouriteBridge.swift FavouriteBridge.m].each { |name| app.source_build_phase.add_file_reference(group.new_file(name)) }
  widget.source_build_phase.add_file_reference(shared)
  widget.source_build_phase.add_file_reference(group.new_file('ScoresWidget.swift'))
  app.add_dependency(widget)
  phase = app.new_copy_files_build_phase('Embed Widget Extension')
  phase.symbol_dst_subfolder_spec = :plug_ins
  phase.add_file_reference(widget.product_reference)
  widget.build_configurations.each do |c|
    c.build_settings.merge!({'PRODUCT_NAME'=>'BancadaScores','PRODUCT_BUNDLE_IDENTIFIER'=>'app.bancada.mobile.scores','INFOPLIST_FILE'=>'../native/Favourites/Info.plist','CODE_SIGN_ENTITLEMENTS'=>'../native/Favourites/Widget.entitlements','DEVELOPMENT_TEAM'=>'4B3VCXD894','SWIFT_VERSION'=>'5.0','SKIP_INSTALL'=>'YES','TARGETED_DEVICE_FAMILY'=>'1','APPLICATION_EXTENSION_API_ONLY'=>'YES'})
  end
  project.save
end

unless project.targets.any? { |t| t.name == 'GoalBadge' }
  group = project.main_group.new_group('GoalBadge','../native/Favourites')
  badge = project.new_target(:app_extension, 'GoalBadge', :ios, '17.0')
  badge.source_build_phase.add_file_reference(group.new_file('GoalBadge.swift'))
  app.add_dependency(badge)
  phase = app.new_copy_files_build_phase('Embed Goal Badge')
  phase.symbol_dst_subfolder_spec = :plug_ins
  phase.add_file_reference(badge.product_reference)
  badge.build_configurations.each do |c|
    c.build_settings.merge!({'PRODUCT_NAME'=>'GoalBadge','PRODUCT_BUNDLE_IDENTIFIER'=>'app.bancada.mobile.goalbadge','INFOPLIST_FILE'=>'../native/Favourites/GoalBadge.plist','DEVELOPMENT_TEAM'=>'4B3VCXD894','SWIFT_VERSION'=>'5.0','SKIP_INSTALL'=>'YES','TARGETED_DEVICE_FAMILY'=>'1','APPLICATION_EXTENSION_API_ONLY'=>'YES','CODE_SIGN_STYLE'=>'Automatic'})
  end
  project.save
end

scores = project.targets.find { |t| t.name == 'BancadaScores' }
unless scores.resources_build_phase.files_references.any? { |r| r.path == 'Seat.png' }
  scores.resources_build_phase.add_file_reference(project.main_group['Favourites'].new_file('Seat.png'))
  project.save
end
