"use client"

import {ServerCard} from "@/components/server-card.tsx";
import {useAuth} from "@serverpulse/shared";
import {Spinner} from "@astryxdesign/core/Spinner";
import {ShieldX} from "lucide-react";
import {Button} from "@/components/ui/button.tsx";

export default function HomePage(){
    const { user, isLoading, isAuthenticated, signOut } = useAuth();

    if(isLoading){
        return(
            <div>
                <Spinner/>
            </div>
        )
    }



    if(!isAuthenticated && !isLoading && !user){
        return(
            <div className={"bg-card items-center justify-center p-5 rounded-lg"}>
                <ShieldX color="#db0000" />
                <p className={"text-primary text-xl"}>Unauthorized</p>
                <p className={"text-sm text-secondary-foreground"}>Please sign in or sign up to access this page</p>
                <Button onClick={()=>{window.location.href = "/auth/login"}}>Sign in</Button>
            </div>
        )
    }

    return(
        <div>
            <p>hi</p>
        </div>
    )
}