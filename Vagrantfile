

Vagrant.configure("2") do |config|

  config.vm.box = "ubuntu/jammy64"
  config.vm.hostname = "medivoice"

  config.vm.network "public_network"

  config.vm.provider "virtualbox" do |vb|
    vb.name = "MediVoice-UC"
    vb.memory = 4096
    vb.cpus = 2
    vb.gui = false
  end

end
